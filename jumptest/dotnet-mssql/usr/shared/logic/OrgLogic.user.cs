
using System;


namespace jumptest
{
   
    public interface IOrgUserLogic : IOrgLogic
    {
        // User-defined methods
    }

    public class OrgUserLogic : OrgLogic, IOrgUserLogic
    {
        public OrgUserLogic()
        {
           
        }
        
    }
}

