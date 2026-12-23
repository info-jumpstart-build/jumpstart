
using System;


namespace jumptest
{
   
    public interface IPrincipalOrgUserLogic : IPrincipalOrgLogic
    {
        // User-defined methods
    }

    public class PrincipalOrgUserLogic : PrincipalOrgLogic, IPrincipalOrgUserLogic
    {
        public PrincipalOrgUserLogic()
        {
           
        }
        
    }
}

