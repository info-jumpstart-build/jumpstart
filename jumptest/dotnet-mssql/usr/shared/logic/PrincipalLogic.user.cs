
using System;


namespace jumptest
{
   
    public interface IPrincipalUserLogic : IPrincipalLogic
    {
        // User-defined methods
    }

    public class PrincipalUserLogic : PrincipalLogic, IPrincipalUserLogic
    {
        public PrincipalUserLogic()
        {
           
        }
        
    }
}

