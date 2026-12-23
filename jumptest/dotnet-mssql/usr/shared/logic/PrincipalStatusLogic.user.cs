
using System;


namespace jumptest
{
   
    public interface IPrincipalStatusUserLogic : IPrincipalStatusLogic
    {
        // User-defined methods
    }

    public class PrincipalStatusUserLogic : PrincipalStatusLogic, IPrincipalStatusUserLogic
    {
        public PrincipalStatusUserLogic()
        {
           
        }
        
    }
}

